const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    return res.status(400).json({ message: path.length ? `${path.join('.')}: ${message}` : message });
  }
  req.body = result.data;
  next();
};

export default validate;
